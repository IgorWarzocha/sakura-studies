# Sakura Studies deployment

The [Sakura picker](https://gpt6-sakura-full-environment.lakebed.app/) runs on Lakebed. Its 3D studies load from [Igor's GitHub Pages repository](https://github.com/IgorWarzocha/sakura-studies). Visitors need no account.

Run `npm ci` with Node 22.18 or newer, then `npm run dev` to preview the picker with the published studies. Run `npm run check` before publishing.

## Publish study updates

1. Review and commit the files under `public/models/`. They will be public. Update the picker entries in `lakebed/client/index.tsx` when adding a study.
2. Run `npm run export:studies`. It prints a fresh temporary directory containing only the committed studies and the Pages configuration. The export adjusts Sol 6.1's landscape links for the two hosts.
3. Verify the GitHub account is `IgorWarzocha`. Sync the exported `models/` tree and `.nojekyll` to the `main` branch of `IgorWarzocha/sakura-studies`. Review the staged paths before pushing. Wait for Pages to build and check the changed study URL without signing in.
4. Verify `npx lakebed auth status` identifies Igor's account, then run `npm run deploy`. The committed `lakebed/lakebed.json` targets the existing Lakebed app. Open the public picker and test the updated study in its preview and full view.

The [original ChatGPT Site](https://gpt6-sakura-full-environment.igorwarzocha.chatgpt.site/) stays online as a snapshot. Its source and hosting configuration are at commit `904a7f5`.
