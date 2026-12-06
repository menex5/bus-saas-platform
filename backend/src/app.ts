import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';

import authRoutes from './routes/auth.routes.js';
import clientRoutes from './routes/client.routes.js';
import companyRoutes from './routes/company.routes.js';
import checkinRoutes from './routes/checkin.routes.js';
import masterRoutes from './routes/master.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { swaggerDocument } from './docs/swagger.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Documentação interativa Swagger UI
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use('/api/auth', authRoutes);
app.use('/api', clientRoutes);
app.use('/api/company', companyRoutes);
app.use('/api/checkin', checkinRoutes);
app.use('/api/master', masterRoutes);

// Sempre após todas as rotas
app.use(errorHandler);

export { app };