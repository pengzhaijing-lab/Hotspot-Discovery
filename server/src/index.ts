import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import searchRoutes from './routes/search';
import sendRoutes from './routes/send';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/api/search', searchRoutes);
app.use('/api/send', sendRoutes);

const staticDir = path.join(__dirname, '..', '..', 'client', 'dist');
app.use(express.static(staticDir));
app.get('*', (_req, res) => {
  res.sendFile(path.join(staticDir, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Hotspot Agent server running on http://localhost:${PORT}`);
});

export default app;
