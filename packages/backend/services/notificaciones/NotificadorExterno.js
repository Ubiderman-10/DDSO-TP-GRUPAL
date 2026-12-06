import { TipoMedioContacto } from "../../domain/MedioDeContacto.js";

export class NotificadorExterno {
  constructor() {
    this.enviosRealizados = [];
  }

  async despachar({ medioDeContacto, contenido, emisorNombre = "Plataforma" }) {
    if (!medioDeContacto || !medioDeContacto.tipo || !medioDeContacto.valor) {
      throw new Error("Medio de contacto inválido para despacho externo");
    }

    let detalleEnvio;

    switch (medioDeContacto.tipo) {
      case TipoMedioContacto.EMAIL:
        detalleEnvio = await this.enviarPorEmail({
          email: medioDeContacto.valor,
          asunto: `Nueva propuesta de colaboración de ${emisorNombre}`,
          cuerpo: contenido,
        });
        break;

      case TipoMedioContacto.WHATSAPP:
        detalleEnvio = await this.enviarPorWhatsApp({
          telefono: medioDeContacto.valor,
          mensaje: `[${emisorNombre}] ${contenido}`,
        });
        break;

      case TipoMedioContacto.SMS:
        detalleEnvio = await this.enviarPorSMS({
          telefono: medioDeContacto.valor,
          mensaje: `[${emisorNombre}] ${contenido}`,
        });
        break;

      default:
        throw new Error(`Canal externo no soportado: ${medioDeContacto.tipo}`);
    }

    const registro = {
      tipo: medioDeContacto.tipo,
      destinatario: medioDeContacto.valor,
      fecha: new Date(),
      detalle: detalleEnvio,
    };

    this.enviosRealizados.push(registro);
    return registro;
  }

  async enviarPorEmail({ email, asunto, cuerpo }) {
    // Simulación del envío de correo electrónico (vía SMTP / SendGrid / etc.)
    return {
      canal: "EMAIL",
      destinatario: email,
      asunto,
      estado: "ENTREGADO",
    };
  }

  async enviarPorWhatsApp({ telefono, mensaje }) {
    // Simulación del envío vía API de WhatsApp (Twilio / Meta Graph API / etc.)
    return {
      canal: "WHATSAPP",
      destinatario: telefono,
      estado: "ENTREGADO",
    };
  }

  async enviarPorSMS({ telefono, mensaje }) {
    // Simulación del envío de SMS
    return {
      canal: "SMS",
      destinatario: telefono,
      estado: "ENTREGADO",
    };
  }

  limpiarHistorial() {
    this.enviosRealizados = [];
  }
}
