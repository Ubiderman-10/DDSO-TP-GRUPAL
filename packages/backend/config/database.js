import mongoose from "mongoose";

export class MongoDBClient {
  static async connect() {
    try {
      const uri = process.env.MONGODB_URI || "mongodb://localhost:27017";
      const dbName = process.env.MONGODB_DB_NAME || "codigo-a-voluntad";

      let conn;
      if (uri.startsWith("mongodb+srv://")) {
        conn = await mongoose.connect(uri, { dbName });
      } else {
        const fullUri = uri.includes("authSource")
          ? uri
          : uri.includes("?")
            ? `${uri}&authSource=admin`
            : `${uri}/${dbName}?authSource=admin`;
        conn = await mongoose.connect(fullUri);
      }

      console.log(`MongoDB is connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      console.error(`Error al conectar a MongoDB: ${error.message}`);
      process.exit(1);
    }
  }

  static async disconnect() {
    await mongoose.disconnect();
  }
}
