import path from "node:path"
import { parse as parseYaml } from "yaml"
import type { Project } from "../index.js"
import { getFrontMatter, renderMdToHtml } from "./templater.js"
import { getFilesInDirectory, type ProjectFile } from "./util.ts"
import config from "../config/index.js"

export class ContentItem {
    file: ProjectFile
    data: any
    path: string
    markdown?: { body: string; attributes: Record<string, any> }
    markup?: string
    processed = false
    outputDir?: string
    outputPath?: string

    constructor(file: ProjectFile) {
        this.file = file
        this.path = path.join(file.relativePath, file.basename)
        if (this.file.text === undefined) {
            this.outputDir = path.join("content", file.relativePath)
            this.outputPath = path.join(this.outputDir, file.filename)
        }
    }
    // parse into usable data, like frontmatter, markup, objects, or arrays
    async process(assets: ProjectFile[]) {
        if (this.file.extension === ".md") {
            this.markdown = await getFrontMatter(this.file.text!)
            if (this.markdown?.body) {
                // provide assets for asset-src-plugin
                this.markup = await renderMdToHtml(this.markdown.body, {
                    assets,
                })
            }
        } else if (this.file.extension === ".json") {
            this.data = JSON.parse(this.file.text!)
        } else if (this.file.extension === ".yaml") {
            this.data = parseYaml(this.file.text!)
        } else if (this.file.text) {
            this.data = this.file.text.trim().split(/\r?\n+/) // collapse multiple newlines
        }
        this.processed = true
    }
    toString() {
        if (this.markup !== undefined) return this.markup
        if (this.markdown) return this.markdown.body
        if (this.data) return JSON.stringify(this.data, null, 2)
        if (this.file.text !== undefined) return this.file.text
        return this.file.filename
    }
}

export async function getProjectContent(
    project: Project,
    assets: ProjectFile[],
) {
    const contentFiles = await getFilesInDirectory(project.paths.CONTENT, {
        extensions: config.CONTENT_EXTENSIONS,
        readFiles: true,
    })
    const contentItems = contentFiles.map((file) => new ContentItem(file))
    // check for duplicate content paths caused by different file types with the same base name
    const duplicatePaths = new Set()
    for (const item of contentItems) {
        const duplicate = contentItems.find(
            (i) => i !== item && i.path === item.path,
        )
        if (duplicate) duplicatePaths.add(item.path)
    }
    for (const path of duplicatePaths) {
        const files = contentItems.filter((i) => i.path === path)
        logger.warn(
            `content name collision found: ${files.map((f) => `"${f.file.filename}"`).join(" ")}`,
        )
    }
    await Promise.all(
        contentItems.map(async (item) => {
            await item.process(assets).catch((e) => {
                logger.warn(
                    `failed to parse ${item.file.filename} ${e.message}`,
                )
            }) // catch to avoid crash on malformed content being actively edited
            // TODO actually do something on catch? warn user?
        }),
    )
    return contentItems
}
