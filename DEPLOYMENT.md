# Sakura Studies deployment

[Sakura Studies](https://igorwarzocha.github.io/sakura-studies/) runs entirely on [Igor's GitHub Pages repository](https://github.com/IgorWarzocha/sakura-studies). Visitors need no account.

Run `npm ci` with Node 22.18 or newer. Run `npm run check` to type-check, lint and build. The command prints a temporary directory you can serve with `python -m http.server --directory DIRECTORY`.

## Publish study updates

1. Review and commit any new files under `public/models/`. They will be public. Update the catalog in `site/picker.tsx` when adding a study.
2. Run `npm run check`. Deploy only the contents of the output directory. It contains the picker, the committed study files and the Pages configuration.
3. Verify the GitHub account is `IgorWarzocha`. Sync the built site to the root of `main` in `IgorWarzocha/sakura-studies`. Review the staged paths before pushing.
4. Wait for Pages to build. Open the public picker without signing in and test the updated study in its preview and full view.

## Earlier public links

The [original ChatGPT Site](https://gpt6-sakura-full-environment.igorwarzocha.chatgpt.site/) and the [Lakebed picker](https://gpt6-sakura-full-environment.lakebed.app/) stay online without redeployment. Their source is at commits `904a7f5` and `707384f`, respectively. Keep the Pages index for Sol 6.1's landscape pointing back to Lakebed. The Pages picker uses `study.html` for that landscape, with navigation back to Pages.
