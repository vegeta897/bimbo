import path from "node:path"

import type { PluginWithOptions } from "markdown-it/index.js"
import type { RenderRule } from "markdown-it/lib/renderer.mjs"

import type { ProjectFile } from "./util.ts"
import config from "../config/index.js"

const defaultRender: RenderRule = (tokens, idx, options, env, self) =>
    self.renderToken(tokens, idx, options)

const urlRx = /^(ftp|https?):\/\//i

const assetSrcPlugin: PluginWithOptions = (md, assets: ProjectFile[]) => {
    if (!assets) return
    const render = md.renderer.rules.image || defaultRender
    md.renderer.rules.image = (tokens, i, opts, env, self) => {
        const token = tokens[i]
        const src = token?.attrGet("src")
        if (
            !src ||
            // TODO: try to resolve absolute/relative paths
            src.startsWith("/") || // ignore absolute paths
            src.startsWith("..") || // ignore relative paths
            urlRx.test(src) // ignore URLs
        ) {
            return render(tokens, i, opts, env, self)
        }
        const assetMatch = assets.find((item) => item.filename === src)
        if (assetMatch) {
            token.attrSet(
                "src",
                path
                    .join(
                        // precalculate this in the asset?
                        "/",
                        config.PROJECT_PATHS.ASSETS,
                        assetMatch.relativePath,
                        assetMatch.filename,
                    )
                    .replaceAll(path.sep, "/"),
            )
        }
        return render(tokens, i, opts, env, self)
    }
}

export default assetSrcPlugin
