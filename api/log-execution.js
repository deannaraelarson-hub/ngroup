
// api/log-execution.js

export default async function handler(req, res) {
    const startTime = Date.now();

    // Generate unique request ID
    const requestId =
        `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

    // Common logging function
    const logExecution = (status, details = {}) => {
        const logEntry = {
            requestId,
            timestamp: new Date().toISOString(),
            method: req.method,
            status,
            duration: `${Date.now() - startTime}ms`,
            ip: req.headers['x-forwarded-for'] ||
                req.socket?.remoteAddress ||
                'unknown',
            userAgent: req.headers['user-agent'] || 'unknown',
            ...details
        };

        if (status === 'ERROR') {
            console.error('[APPLICATION EXECUTION]', logEntry);
        } else {
            console.info('[APPLICATION EXECUTION]', logEntry);
        }
    };

    try {
        // Log incoming request
        logExecution('STARTED');

        // Only accept POST requests
        if (req.method !== 'POST') {
            logExecution('ERROR', {
                reason: 'Method Not Allowed',
                receivedMethod: req.method
            });

            return res.status(405).json({
                success: false,
                error: 'Method Not Allowed',
                requestId
            });
        }

        // Validate content type
        const contentType = req.headers['content-type'] || '';

        if (!contentType.includes('application/json')) {
            logExecution('ERROR', {
                reason: 'Invalid Content-Type',
                contentType
            });

            return res.status(415).json({
                success: false,
                error: 'Content-Type must be application/json',
                requestId
            });
        }

        // Extract request body
        const { message } = req.body || {};

        // Validate message
        if (
            typeof message !== 'string' ||
            message.trim().length === 0
        ) {
            logExecution('ERROR', {
                reason: 'Invalid diagnostic message',
                bodyReceived: true
            });

            return res.status(400).json({
                success: false,
                error: 'Invalid diagnostic message',
                requestId
            });
        }

        // Limit message size
        if (message.length > 2000) {
            logExecution('ERROR', {
                reason: 'Message too large',
                messageLength: message.length
            });

            return res.status(413).json({
                success: false,
                error: 'Message too large',
                requestId
            });
        }

        // Log successful diagnostic execution
        logExecution('SUCCESS', {
            event: 'Diagnostic event received',
            message,
            messageLength: message.length
        });

        return res.status(200).json({
            success: true,
            message: 'Diagnostic event logged successfully',
            requestId,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        // Log unexpected server errors
        logExecution('ERROR', {
            reason: 'Internal server error',
            errorName: error?.name || 'UnknownError',
            errorMessage: error?.message || 'Unknown error',
            stack: error?.stack || null
        });

        return res.status(500).json({
            success: false,
            error: 'Internal server error',
            requestId
        });
    }
}
