import mongoose from "mongoose";
import dns from "node:dns";

//dns.setDefaultResultOrder("ipv4first");
dns.setServers(["8.8.8.8", "8.8.4.4"])

async function conectarDataBase() {
  await mongoose.connect(process.env.DB_CONNECTION_STRING);
  return mongoose.connection;
}

export default conectarDataBase;