/**
 * MediCover Member Card — Mock API Server
 *
 * Simulates an API that returns member data with front/back ID card images
 * encoded as base64 byte arrays (as a real backend would return them).
 *
 * Endpoints:
 *   GET /api/member-card   → member data + base64 SVG card images
 *   GET /health            → server health check
 *   GET /card              → serve the HTML card template
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
// Matches .NET Core's default HTTP development port so the mock behaves
// like a real ASP.NET Core Web API running locally.
const PORT = 5000;

app.use(cors());
app.use(express.json());

// ── Mock member data ─────────────────────────────────────────────────────────
const MOCK_MEMBER = {
  id: 'USR-0042',
  name: 'John Doe',
  memberId: 'MCI-2024-001234',
  plan: 'Gold Premium',
  group: 'GRP-007',
  memberSince: 'January 2020',
  validThrough: '12/2026',
  dob: '1985-06-15',
  phone: '1-800-MCI-HELP',
};

// ── SVG card templates ────────────────────────────────────────────────────────

function buildFrontCardSVG(member) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="340" viewBox="0 0 540 340">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1a237e"/>
      <stop offset="100%" stop-color="#0d47a1"/>
    </linearGradient>
    <clipPath id="cardClip">
      <rect width="540" height="340" rx="20" ry="20"/>
    </clipPath>
  </defs>

  <!-- Card background -->
  <rect width="540" height="340" rx="20" ry="20" fill="url(#bgGrad)"/>

  <g clip-path="url(#cardClip)">
    <!-- Decorative circles -->
    <circle cx="480" cy="-30" r="120" fill="rgba(255,255,255,0.05)"/>
    <circle cx="520" cy="320" r="100" fill="rgba(255,255,255,0.04)"/>

    <!-- Gold accent bar -->
    <rect x="0" y="62" width="540" height="3" fill="#FFD700" opacity="0.85"/>

    <!-- Header: logo + title -->
    <text x="24" y="42" font-family="Arial, Helvetica, sans-serif" font-size="21" font-weight="bold" fill="white">&#9670; MEDICOVER HEALTH PLAN</text>
    <text x="26" y="58" font-family="Arial, Helvetica, sans-serif" font-size="9" fill="#90caf9" letter-spacing="3">MEMBER IDENTIFICATION CARD</text>

    <!-- Photo placeholder box -->
    <rect x="430" y="76" width="92" height="112" rx="8" fill="rgba(255,255,255,0.10)" stroke="#90caf9" stroke-width="1.5"/>
    <text x="476" y="132" font-family="Arial" font-size="10" fill="#90caf9" text-anchor="middle">PHOTO</text>

    <!-- Member Name -->
    <text x="24" y="100" font-family="Arial" font-size="10" fill="#90caf9" letter-spacing="1">MEMBER NAME</text>
    <text x="24" y="124" font-family="Arial" font-size="23" font-weight="bold" fill="white">${member.name}</text>

    <!-- Member ID -->
    <text x="24" y="160" font-family="Arial" font-size="10" fill="#90caf9" letter-spacing="1">MEMBER ID</text>
    <text x="24" y="182" font-family="Arial" font-size="17" fill="white" letter-spacing="1">${member.memberId}</text>

    <!-- Plan Type -->
    <text x="24" y="218" font-family="Arial" font-size="10" fill="#90caf9" letter-spacing="1">PLAN TYPE</text>
    <text x="24" y="242" font-family="Arial" font-size="16" font-weight="bold" fill="#FFD700">${member.plan}</text>

    <!-- Valid Through -->
    <text x="270" y="218" font-family="Arial" font-size="10" fill="#90caf9" letter-spacing="1">VALID THROUGH</text>
    <text x="270" y="242" font-family="Arial" font-size="16" fill="white">${member.validThrough}</text>

    <!-- Bottom bar -->
    <rect x="0" y="296" width="540" height="44" fill="rgba(0,0,0,0.35)"/>
    <text x="24" y="318" font-family="Arial" font-size="10" fill="#90caf9">Member Since: ${member.memberSince}  |  Group No: ${member.group}</text>
    <text x="24" y="334" font-family="Arial" font-size="10" fill="#64b5f6">Customer Service: ${member.phone}</text>
  </g>
</svg>`;
}

function buildBackCardSVG(member) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="340" viewBox="0 0 540 340">
  <defs>
    <linearGradient id="bgGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1a237e"/>
      <stop offset="100%" stop-color="#0d47a1"/>
    </linearGradient>
    <clipPath id="cardClip2">
      <rect width="540" height="340" rx="20" ry="20"/>
    </clipPath>
  </defs>

  <!-- Card background -->
  <rect width="540" height="340" rx="20" ry="20" fill="url(#bgGrad2)"/>

  <g clip-path="url(#cardClip2)">
    <!-- Decorative circles -->
    <circle cx="60" cy="320" r="100" fill="rgba(255,255,255,0.04)"/>

    <!-- Magnetic stripe -->
    <rect x="0" y="38" width="540" height="54" fill="#111"/>

    <!-- Signature strip -->
    <rect x="24" y="118" width="360" height="52" rx="5" fill="white"/>
    <rect x="24" y="118" width="360" height="20" rx="5" fill="#e8eaf6"/>
    <text x="34" y="132" font-family="Arial" font-size="8.5" fill="#555" letter-spacing="1">AUTHORIZED SIGNATURE</text>
    <!-- Signature stripe pattern -->
    <line x1="24" y1="148" x2="384" y2="148" stroke="#ccc" stroke-width="0.5"/>
    <text x="36" y="162" font-family="Arial" font-size="14" fill="#333" font-style="italic">${member.name}</text>

    <!-- CVV box -->
    <rect x="404" y="118" width="112" height="52" rx="5" fill="white"/>
    <text x="460" y="138" font-family="Arial" font-size="8.5" fill="#555" text-anchor="middle" letter-spacing="1">CVV2 / CVC2</text>
    <text x="460" y="162" font-family="Arial" font-size="22" font-weight="bold" fill="#1a237e" text-anchor="middle">789</text>

    <!-- Instructions -->
    <text x="24" y="206" font-family="Arial" font-size="9.5" fill="rgba(255,255,255,0.8)">This card is the property of MediCover Health Plan. If found, please return to:</text>
    <text x="24" y="222" font-family="Arial" font-size="9.5" fill="#90caf9">MediCover Health Plan, 123 Health Avenue, Medical City, MC 90210</text>

    <!-- Contact info -->
    <rect x="24" y="242" width="492" height="1" fill="rgba(255,255,255,0.15)"/>
    <text x="24" y="262" font-family="Arial" font-size="11" font-weight="bold" fill="#FFD700">Customer Service: ${member.phone}</text>
    <text x="24" y="280" font-family="Arial" font-size="10" fill="#90caf9">24/7 Nurse Line: 1-800-MCI-NURS  |  www.medicover.com</text>

    <!-- Bottom bar -->
    <rect x="0" y="304" width="540" height="36" fill="rgba(0,0,0,0.35)"/>
    <text x="24" y="326" font-family="Arial" font-size="8.5" fill="#64b5f6">MediCover Health Plan is a registered health benefit plan. Member ID: ${member.memberId}</text>
  </g>
</svg>`;
}

// ── Convert SVG string → base64 (simulates byte[] response) ─────────────────
function svgToBase64(svgString) {
  return Buffer.from(svgString, 'utf-8').toString('base64');
}

// ── Routes ───────────────────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({ status: 'ok', server: 'MediCover Mock API', timestamp: new Date().toISOString() });
});

/**
 * GET /api/member-card
 *
 * Returns member information and card images as base64-encoded byte arrays.
 * In a real system, frontImage / backImage would be base64-encoded PNG/JPEG bytes
 * from a document storage service. Here we use SVG for zero-dependency generation.
 */
app.get('/api/member-card', (req, res) => {
  // Simulate small network delay
  setTimeout(() => {
    const frontSVG = buildFrontCardSVG(MOCK_MEMBER);
    const backSVG = buildBackCardSVG(MOCK_MEMBER);

    res.json({
      success: true,
      member: {
        id: MOCK_MEMBER.id,
        name: MOCK_MEMBER.name,
        memberId: MOCK_MEMBER.memberId,
        plan: MOCK_MEMBER.plan,
        group: MOCK_MEMBER.group,
        memberSince: MOCK_MEMBER.memberSince,
        validThrough: MOCK_MEMBER.validThrough,
        dob: MOCK_MEMBER.dob,
        phone: MOCK_MEMBER.phone,
      },
      // base64-encoded byte arrays (image/svg+xml)
      frontImage: svgToBase64(frontSVG),
      backImage: svgToBase64(backSVG),
      imageType: 'image/svg+xml',
    });
  }, 400);
});

// Serve the HTML card template
app.get('/card', (req, res) => {
  const htmlPath = path.join(__dirname, '..', 'card-template.html');
  if (fs.existsSync(htmlPath)) {
    res.sendFile(htmlPath);
  } else {
    res.status(404).send('card-template.html not found');
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n  MediCover Mock API running at http://localhost:${PORT}`);
  console.log(`  GET /api/member-card  → member data + base64 card images`);
  console.log(`  GET /card             → HTML card template`);
  console.log(`  GET /health           → health check\n`);
});
