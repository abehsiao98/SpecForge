import { cors } from 'hono/cors'
import { config } from '../config.js'

export const corsMiddleware = cors({
  origin: [config.cors.origin],
  credentials: true,
  allowHeaders: ['Content-Type', 'Authorization'],
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  maxAge: 86400,
})
