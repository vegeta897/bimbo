import type { PluginWithOptions } from "markdown-it/index.js"
import type { RenderRule } from "markdown-it/lib/renderer.mjs"
import type { ContentItem } from "./content.ts"

const defaultRender: RenderRule = (tokens, idx, options, env, self) =>
    self.renderToken(tokens, idx, options)

const urlRx = /^(ftp|https?):\/\//i

const contentSrcPlugin: PluginWithOptions = (
    md,
    contentItems: ContentItem[],
) => {
    if (!contentItems) return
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
        const contentMatch = contentItems.find(
            (item) => item.file.filename === src,
        )
        if (contentMatch?.outputPath) {
            token.attrSet(
                "src",
                "/" + contentMatch.outputPath.replaceAll("\\", "/"),
            )
        }
        return render(tokens, i, opts, env, self)
    }
}

export default contentSrcPlugin
