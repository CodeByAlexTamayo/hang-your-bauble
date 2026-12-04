# Hang your bauble

A shared Christmas tree on a big screen. Guests scan a QR code, draw on a bauble with their finger, and watch it float onto the tree.

- `index.html` – prototype: big screen and phone side by side
- `tree.html` – the big screen (double-click for full screen)
- `draw.html` – the phone page opened from the QR code

**First draft:** baubles sync only inside one browser (localStorage + BroadcastChannel). A shared backend comes next, so real phones can send to the big screen.
