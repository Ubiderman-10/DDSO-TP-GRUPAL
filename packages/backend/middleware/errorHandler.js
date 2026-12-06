import { AppError } from "../errors/AppError.js";

export function errorHandler(err, req, res, next) {
    console.error(err);

    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            status: err.status,
            message: err.message,
            timestamp: err.timestamp,
        });
    }
    if (err.name === "CastError") {
        return res.status(400).json({ status: "fail", message: `El id '${err.value}' no tiene un formato válido` });
    }
    if (err.name === "ValidationError" && err.errors) {
        const mensaje = Object.values(err.errors).map((e) => e.message).join(" | ");
        return res.status(422).json({ status: "fail", message: mensaje });
    }
    if (err.code === 11000) {
        return res.status(409).json({ status: "fail", message: "El recurso ya existe (violación de índice único)" });
    }
    return res.status(500).json({ status: "error", message: "Error interno del servidor" });
}