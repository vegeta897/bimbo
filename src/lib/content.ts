import path from "node:path"
import { parse as parseYaml } from "yaml"
import type { Project } from "../index.js"
import { getFrontMatter, renderMdToHtml } from "./templater.js"
import {
    getFilesInDirectory,
    setPropertyByPath,
    type ProjectFile,
} from "./util.ts"

async function parseFileContent(file: ProjectFile) {
    switch (file.extension) {
        case ".md":
            const { body, attributes } = await getFrontMatter(file.content)
            const markup = await renderMdToHtml(body)
            const noAttributes = Object.keys(attributes).length === 0
            // return markup directly if there are no attributes
            if (noAttributes) return markup
            return { body: markup, ...attributes }
        case ".json":
            return JSON.parse(file.content)
        case ".yaml":
            return parseYaml(file.content)
        default:
            return file.content.trim().split(/\r?\n+/) // collapse multiple newlines
    }
}

type Content = string | any[] | Record<string, any>

export async function getProjectContent(project: Project) {
    const content: Record<string, Content> = {}
    const contentFiles = await getFilesInDirectory(project.paths.CONTENT)
    await Promise.all(
        contentFiles.map(async (file) => {
            const contentPath = path.join(file.relativePath, file.basename)
            const data = await parseFileContent(file).catch(() => {
                logger.warn(`failed to parse ${file.filename}`)
            }) // catch to avoid crash on malformed content being actively edited
            // TODO actually do something on catch? warn user?
            setPropertyByPath(content, contentPath, data)
        }),
    )
    return content
}
