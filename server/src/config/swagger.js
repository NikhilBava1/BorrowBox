const path = require("path");
const swaggerJsdoc = require("swagger-jsdoc");
const env = require("./env");

const options = {
  definition: {
    openapi: "3.0.3",
    info: {
      title: "BorrowBox API",
      version: "1.0.0",
      description:
        "REST API for BorrowBox, a college-focused item borrowing and sharing platform."
    },
    servers: [
      {
        url: env.appUrl,
        description: "BorrowBox server"
      }
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "accessToken"
        }
      }
    }
  },
  apis: [path.join(__dirname, "../routes/*.js")]
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;

