// Google AdSense settings. Ads stay OFF until publisherId is filled in.
// 1. Publisher ID: AdSense → Account → Settings → Account information, looks like "ca-pub-1234567890123456".
// 2. Slot IDs: AdSense → Ads → By ad unit → Display ads → create a responsive unit; copy its "data-ad-slot" number.
export const ADSENSE = {
  publisherId: "",          // e.g. "ca-pub-1234567890123456"
  slots: {
    top: "",                // public page: ad at the top
    middle: "",             // ad shown before YOUR DIGITAL WORKSPACE
    bottom: ""              // ad shown above the footer
  }
};
