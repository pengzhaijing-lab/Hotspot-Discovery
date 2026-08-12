import nodemailer from 'nodemailer';
import { Report } from '../types';

function buildEmailHtml(subject: string, report: Report): string {
  const hotspotsHtml = report.hotspots
    .map(
      (h) => `
    <div style="margin-bottom: 24px; padding: 16px; background: #fafafa; border-radius: 8px; border-left: 4px solid #4a90d9;">
      <h3 style="color: #1a1a2e; margin: 0 0 8px 0;">
        ${h.title} <span style="color: #4a90d9; font-size: 14px;">⭐${h.valueScore}/10</span>
      </h3>
      <p style="color: #555; margin: 0 0 12px 0;">${h.summary}</p>
      <p style="color: #888; font-size: 12px; margin: 0 0 8px 0;">可信度: ${h.credibility.score}/10 — ${h.credibility.reasoning}</p>
      ${h.keyFacts.length ? `<p style="color: #333; font-size: 13px;"><strong>关键证据：</strong><br>${h.keyFacts.map((f) => `• ${f.fact} <a href="${f.sourceUrl}">[来源]</a>`).join('<br>')}</p>` : ''}
      ${h.uncertainties.length ? `<p style="color: #e67e22; font-size: 13px;"><strong>⚠️ 不确定：</strong><br>${h.uncertainties.map((u) => `• ${u}`).join('<br>')}</p>` : ''}
      <p style="color: #999; font-size: 11px;">来源: ${h.sources.map((s) => `<a href="${s.url}">${s.source}</a>`).join(', ')}</p>
    </div>`
    )
    .join('\n');

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif; background: #f5f5f5; padding: 20px;">
  <div style="max-width: 680px; margin: 0 auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 12px rgba(0,0,0,0.08);">
    <div style="background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); color: #fff; padding: 32px 40px; text-align: center;">
      <h1 style="margin: 0 0 8px 0; font-size: 24px;">${subject}</h1>
      <p style="margin: 0; opacity: 0.8; font-size: 13px;">
        覆盖 ${report.overview.totalSources} 个来源 | ${report.overview.finalHotspots} 条热点
      </p>
    </div>
    <div style="padding: 32px 40px;">
      ${hotspotsHtml}
    </div>
    <div style="background: #fafafa; padding: 16px 40px; text-align: center; color: #999; font-size: 12px;">
      本报告由 Hotspot Agent 自动生成 | ${report.generatedAt}
    </div>
  </div>
</body>
</html>`;
}

export async function sendReportEmail(
  to: string[],
  subject: string,
  report: Report
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const html = buildEmailHtml(subject, report);

  try {
    const info = await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: to.join(', '),
      subject,
      html,
    });
    return { success: true, messageId: info.messageId };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
