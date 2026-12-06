import { AppError } from "./AppError.js";

export class ConflictError extends AppError {
    constructor(message = "Conflicto con el recurso existente") {
        super(message, 409);
    }
}