// Site-wide switches. `snap` was one of the design's editable props (Claude Design "tweaks").
export default {
  // GSAP snapping to each project card while the Projects section is pinned
  snap: true,
  // Cloudflare Turnstile site key for the contact form's spam check. Site keys are public, so it lives here; the
  // matching secret key is the TURNSTILE_SECRET_KEY Pages secret (see README).
  turnstileSiteKey: '0x4AAAAAAGp62smEREnzb7rE'
};
