import { Router, Request, Response } from 'express';
import { sendReportEmail } from '../services/email';
import { SendEmailRequest } from '../types';

const router = Router();

router.post('/email', async (req: Request, res: Response) => {
  try {
    const { to, subject, report } = req.body as SendEmailRequest;

    if (!to?.length || !subject?.trim() || !report) {
      res.status(400).json({ error: 'to, subject, and report are required' });
      return;
    }

    const result = await sendReportEmail(to, subject, report);
    res.json(result);
  } catch (err: any) {
    console.error('send email error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

export default router;
