import fs from "fs";
import morgan from "morgan";

const accessLogStream = fs.createWriteStream("access.log", { flags: "a" });

const loggerMiddleware = morgan("combined", { stream: accessLogStream });

export default loggerMiddleware;
