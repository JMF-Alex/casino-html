# Deploy to GitHub Pages

1. Create an empty repository on GitHub.
2. From this folder:

```sh
git init -b main
git add .
git commit -m "Lucky Comet Casino"
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```

3. On GitHub: **Settings → Pages → Build and deployment → Deploy from a branch**, choose `main` and `/ (root)`, then Save.
4. After a minute or two the site is at `https://<user>.github.io/<repo>/`.

`.nojekyll` tells Pages to serve the files as they are. All paths are relative, so a project subfolder works.

## Updating

Commit and push. Player saves stay, because they are stored in each browser.
