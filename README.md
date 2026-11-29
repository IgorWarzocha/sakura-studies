# Sakura Studies

[Sakura Studies](https://igorwarzocha.github.io/sakura-studies/) brings together interactive sakura gardens and landscapes. Visitors need no account.

## Preview locally

From `website/`, run `npm ci` with Node 22.18 or newer, then `npm run check` to type-check, lint and build. The last line is the temporary output directory. Serve it with `python -m http.server --directory DIRECTORY` and open [localhost:8000](http://localhost:8000/).

## Publish a study

1. Put only files ready for publication under `website/public/models/`. Add the study to `website/site/studies.ts` for Pi or `website/site/gemini-studies.ts` for Antigravity CLI. The picker and comparison page share this catalog. Keep benchmark workspaces and snapshots out of this public repository.
2. Review and commit the source changes, then run `npm run check` from `website/`. The build reads study files from the current commit, not the working tree.
3. Push the reviewed source to `main` as `IgorWarzocha`. The **Publish Sakura Studies** workflow checks the source, builds the static files and deploys them to Pages. Do not commit built output.
4. Once the workflow succeeds, open the public picker and test the study in its preview and full view.

## Earlier public links

The [original ChatGPT Site](https://gpt6-sakura-full-environment.igorwarzocha.chatgpt.site/) and the [Lakebed picker](https://gpt6-sakura-full-environment.lakebed.app/) stay online without redeployment. Their source is at commits `904a7f5` and `707384f`, respectively. Keep the Pages index for Sol 6.1's landscape pointing back to Lakebed. The Pages picker uses `study.html` for that landscape, with navigation back to Pages.
