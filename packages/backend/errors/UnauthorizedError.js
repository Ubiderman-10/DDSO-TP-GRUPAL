import { AppError } from "./AppError.js";

export class UnauthorizedError extends AppError {
    constructor(message = "Tenés que iniciar sesión para realizar esta acción") {
        super(message, 401);
    }
}
