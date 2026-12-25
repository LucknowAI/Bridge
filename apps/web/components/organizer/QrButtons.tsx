"use client";

/** Prints the poster, or saves just the code as a picture for a slide or a message. */
export default function QrButtons({ svg, name }: { svg: string; name: string }) {
  function save() {
    const image = new Image();
    image.onload = () => {
      const canvas = Object.assign(document.createElement("canvas"), { width: 1200, height: 1200 });
      canvas.getContext("2d")!.drawImage(image, 0, 0, 1200, 1200);
      const link = Object.assign(document.createElement("a"), { href: canvas.toDataURL("image/png"), download: `${name}-qr.png` });
      link.click();
    };
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return <div className="choice-buttons">
    <button type="button" className="btn" onClick={() => window.print()}>Print this page</button>
    <button type="button" className="btn btn-secondary" onClick={save}>Save the code as a picture</button>
  </div>;
}
