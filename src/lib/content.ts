import path from "node:path"
import { parse as parseYaml } from "yaml"
import type { Project } from "../index.js"
import { getFrontMatter, renderMdToHtml } from "./templater.js"
import { getFilesInDirectory, type ProjectFile } from "./util.ts"

interface IContentItem {
    toString: () => string
    process: (content: ContentItem[]) => Promise<void>
}

export class ContentItem implements IContentItem {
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
    async process(content: ContentItem[]) {
        if (this.file.extension === ".md") {
            this.markdown = await getFrontMatter(this.file.text!)
            if (this.markdown?.body) {
                this.markup = await renderMdToHtml(this.markdown.body, {
                    content,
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

export async function getProjectContent(project: Project) {
    const contentFiles = await getFilesInDirectory(project.paths.CONTENT)
    const contentItems = contentFiles.map((file) => new ContentItem(file))
    await Promise.all(
        contentItems.map(async (item) => {
            await item.process(contentItems).catch((e) => {
                logger.warn(
                    `failed to parse ${item.file.filename} ${e.message}`,
                )
            }) // catch to avoid crash on malformed content being actively edited
            // TODO actually do something on catch? warn user?
        }),
    )
    return contentItems
}
