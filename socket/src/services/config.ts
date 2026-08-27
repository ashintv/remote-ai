
import { config } from "dotenv";
import { Logger } from "./logger.js";

config()

const logger = new Logger(import.meta.url);

class Config {
    private static config: Config | undefined
    enviroment: "production" | "development" = "development"
    json_secret: string

    constructor() {
        const env = process.env.ENV
        if (env === "production" || env === "development") {
            this.enviroment = env
            logger.info(`Environment set to "${env}"`)
        } else {
            logger.warn(`ENV not set or unrecognised — defaulting to "development"`)
        }

        const json_secret = process.env.JSON_SECRET
        if (!json_secret) {
            logger.error("JSON_SECRET environment variable is not set")
            throw new Error("JSON_SECRET environment variable is not set")
        }
        this.json_secret = json_secret
        logger.info("Config loaded successfully")
    }

    getConfig = (): Config => {
        if (Config.config == undefined) {
            logger.info("Creating new Config instance")
            Config.config = new Config()
        }
        return Config.config
    }
}