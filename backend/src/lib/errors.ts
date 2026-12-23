export class AppError extends Error {
    public statusCode: number;
    public isOperational: boolean;

    constructor (message: string, statusCode: number, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
    }
}

export class InvalidRequest extends AppError {
    constructor (message: string = "Invalid request") {
        super(message, 400);
    }
}

export class Unauthorized extends AppError {
    constructor (message: string = "Unauthorized") {
        super(message, 401);
    }
}

export class Forbidden extends AppError {
    constructor (message: string = "Forbidden") {
        super(message, 403);
    }
}

export class NotFound extends AppError {
    constructor (message: string = "Not found") {
        super(message, 404);
    }
}

export class Conflict extends AppError {
    constructor (message: string = "Conflict") {
        super(message, 409);
    }
}

export class TooManyRequests extends AppError {
    constructor (message: string = "Too many requests") {
        super(message, 429);
    }
}