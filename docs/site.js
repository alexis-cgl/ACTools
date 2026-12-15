// Affiche le numéro et la taille de la dernière version (facultatif : le site fonctionne sans).
(async () => {
  const year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());
  try {
    const response = await fetch('https://api.github.com/repos/alexis-cgl/ACTools/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) return;
    const release = await response.json();
    const tag = String(release.tag_name || '').replace(/^v/, '');
    if (!/^\d+\.\d+\.\d+$/.test(tag)) return;
    const setup = (release.assets || []).find(a => a.name === 'ACTools-win-Setup.exe');
    const size = setup ? ` · ${Math.round(setup.size / 1048576)} Mo` : '';
    const date = release.published_at ? ` · ${new Date(release.published_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}` : '';
    for (const el of document.querySelectorAll('[data-version]')) el.textContent = `Version ${tag}${date}${size}`;
  } catch {
    // Hors ligne ou limite de l'API atteinte : on garde le texte par défaut.
  }
})();
