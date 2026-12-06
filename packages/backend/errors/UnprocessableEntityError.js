import { AppError } from "./AppError.js";

export class UnprocessableEntityError extends AppError {
    constructor(message) {
        super(message, 422);
    }
}