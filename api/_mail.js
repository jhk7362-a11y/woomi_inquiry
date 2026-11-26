const nodemailer = require('nodemailer');

const SUPABASE_URL = 'https://dmyctkxfwzwgyroxkogb.supabase.co';

/* ── 담당자 이메일 (서버에만 보관) ── */
const EMAIL_MAP = {
  "편도민":  "dmpyun@wm.co.kr",
  "장형규":  "jhk2397@wm.co.kr",
  "김성윤":  "ksy0501@wm.co.kr",
  "김정우":  "kjw0720@wm.co.kr",
  "윤성훈":  "ysh880104@wm.co.kr",
};

// 주소 하나만 허용 (쉼표 등으로 여러 명에게 보내는 것 방지)
const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
});

function mailConfigured() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function render(v) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <style>
    body { margin: 0; padding: 0; background-color: #f4f6f9; font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif; }
    .wrapper { max-width: 600px; margin: 40px auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    .header { background: linear-gradient(135deg, #1a3c6e, #2e6dbf); padding: 32px 40px; text-align: center; }
    .header h1 { margin: 0; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: -0.3px; }
    .header p { margin: 6px 0 0; color: rgba(255,255,255,0.75); font-size: 13px; }
    .badge { display: inline-block; background: rgba(255,255,255,0.2); color: #fff; font-size: 12px; padding: 4px 12px; border-radius: 20px; margin-top: 12px; }
    .body { padding: 36px 40px; }
    .section-title { font-size: 11px; font-weight: 700; color: #2e6dbf; letter-spacing: 1px; text-transform: uppercase; margin-bottom: 16px; }
    .info-table { width: 100%; border-collapse: collapse; margin-bottom: 28px; }
    .info-table tr td { padding: 10px 0; border-bottom: 1px solid #f0f0f0; font-size: 14px; color: #333; vertical-align: top; }
    .info-table tr td:first-child { color: #888; width: 110px; font-size: 13px; }
    .info-table tr:last-child td { border-bottom: none; }
    .content-box { background: #f8f9fc; border-left: 4px solid #2e6dbf; border-radius: 0 8px 8px 0; padding: 20px 24px; font-size: 14px; color: #333; line-height: 1.8; white-space: pre-wrap; }
    .footer { background: #f4f6f9; padding: 20px 40px; text-align: center; font-size: 12px; color: #aaa; border-top: 1px solid #eee; }
    a { color: #2e6dbf; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <h1>우미 경영지원팀 문의 접수</h1>
      <p>${esc(v.header_message)}</p>
    </div>
    <div class="body">
      <div class="section-title">문의자 정보</div>
      <table class="info-table">
        <tr><td>성명</td><td>${esc(v.name)}</td></tr>
        <tr><td>사번</td><td>${esc(v.employee_id)}</td></tr>
        <tr><td>소속</td><td>${esc(v.department)}</td></tr>
        <tr><td>회신 이메일</td><td><a href="mailto:${esc(v.reply_email)}">${esc(v.reply_email)}</a></td></tr>
        <tr><td>문의 유형</td><td>${esc(v.inquiry_type)}</td></tr>
        <tr><td>제목</td><td>${esc(v.subject)}</td></tr>
      </table>
      <div class="section-title">문의 내용</div>
      <div class="content-box">${esc(v.message)}</div>
    </div>
    <div class="footer">
      본 메일은 우미 경영지원 문의 페이지에서 자동 발송되었습니다.
    </div>
  </div>
</body>
</html>`;
}

function sendMail(to, v) {
  return transporter.sendMail({
    from: { name: '우미 경영지원팀 문의', address: process.env.GMAIL_USER },
    to,
    subject: `[우미 경영지원팀 문의] ${String(v.subject ?? '').replace(/[\r\n]+/g, ' ')}`,
    html: render(v),
  });
}

module.exports = { SUPABASE_URL, EMAIL_MAP, EMAIL_RE, mailConfigured, render, sendMail };
