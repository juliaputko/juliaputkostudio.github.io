# juliaputkostudio.github.io
My portfolio

Take a look at my work in progress:

https://juliaputko.github.io/juliaputkostudio.github.io/

## Publishing uploads to the sketchbook

The stencil maker processes images locally and never publishes them. Public uploads are selected
separately on the Sketchbook page and require the owner's fine-grained GitHub token.

1. Open GitHub **Settings → Developer settings → Personal access tokens → Fine-grained tokens**.
2. Create a token owned by `juliaputko`.
3. Under **Repository access**, select only `juliaputko/juliaputkostudio.github.io`.
4. Under **Repository permissions**, give **Contents** read and write access. Metadata read access
   is added automatically.
5. Open the Sketchbook page, paste the token into **Upload Files**, and connect.

The token is saved in that browser's local storage for convenience. Use **Forget Saved Token**
before using a shared device, and revoke the token in GitHub settings if the device is lost.
The token must never be added to this repository or any JavaScript file.

While connected, files selected in the Sketchbook upload section are committed to
`assets/sketchbook/uploads/` and added to `data/sketchbook-images.json`. GitHub Pages may take a
minute or two to show a new image publicly.
