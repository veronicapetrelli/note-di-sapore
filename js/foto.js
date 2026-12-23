// Rimpicciolisce le foto prima di caricarle, così occupano poco spazio.

async function riduci(immagine, lato, qualita) {
  const scala = Math.min(1, lato / Math.max(immagine.width, immagine.height));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(immagine.width * scala));
  tela.height = Math.max(1, Math.round(immagine.height * scala));
  const c = tela.getContext('2d');
  c.fillStyle = '#fff';
  c.fillRect(0, 0, tela.width, tela.height);
  c.drawImage(immagine, 0, 0, tela.width, tela.height);
  const blob = await new Promise((r) => tela.toBlob(r, 'image/jpeg', qualita));
  if (!blob) throw new Error('foto');
  return blob;
}

export async function preparaFoto(file) {
  let immagine;
  try {
    immagine = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`Non riesco a leggere "${file.name}". Prova con una foto JPG o PNG.`);
  }
  try {
    return { grande: await riduci(immagine, 1600, 0.8), piccola: await riduci(immagine, 480, 0.75) };
  } finally {
    immagine.close();
  }
}
