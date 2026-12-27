import path from "node:path"

import { parse as parseYaml } from "yaml"

import type { Project } from "../index.js"
import config from "../config/index.js"
import {
    getFilesInDirectory,
    getPropertyByPath,
    type ProjectFile,
} from "./util.ts"
import type { SiteData } from "./site-generator.ts"
import { renderMdToHtml } from "./templater.js"

type Page = (
    | {
          type: ".md"
          template: string
          data: Record<string, any>
      }
    | { type: ".hbs" | ".html" }
) & {
    file: ProjectFile
    outputPath: string
}

type Factory = {
    template: string
    collection?: string
    content?: string
    defaults?: Record<string, any>
    rss?: boolean
}

export async function processProjectPages(
    project: Project,
    siteData: SiteData,
) {
    const pages: Page[] = []
    const collections: SiteData["_collections"] = {}

    const pageFiles = await getFilesInDirectory(project.paths.PAGES)

    await Promise.all(
        pageFiles.map(async (file) => {
            if (file.extension === ".yaml") {
                const factory = parseYaml(file.content) as Factory
                if (!factory.template) {
                    logger.error(`factory "${file.filename}" has no template`)
                    return
                }
                const contentPath = factory.content ?? file.relativePath
                const content = getPropertyByPath(
                    siteData._content,
                    contentPath,
                )
                const template = path.join(
                    project.paths.TEMPLATES,
                    factory.template,
                )
                const collectionItems: any[] = []
                for (const [name, data] of Object.entries(content)) {
                    // TODO default data values, rss
                    const collectionItem = {
                        ...data,
                        // TODO detect content type to determine if md rendering is needed
                        body: await renderMdToHtml(data.body),
                        _title: name,
                        _relativeUrl: path.join(
                            file.relativePath,
                            name + config.BUILT_PAGE_EXTENSION,
                        ),
                    }
                    collectionItems.push(collectionItem)
                    pages.push({
                        type: ".md",
                        data: collectionItem,
                        template,
                        file,
                        outputPath: path.join(
                            project.paths.OUTPUT,
                            collectionItem._relativeUrl,
                        ),
                    })
                }
                if (factory.collection) {
                    collections[factory.collection] = collectionItems
                }
            } else if (file.extension === ".hbs") {
                const outputPath = path.join(
                    project.paths.OUTPUT,
                    file.relativePath,
                    file.basename + config.BUILT_PAGE_EXTENSION,
                )
                pages.push({ type: ".hbs", outputPath, file })
            }
        }),
    )

    return { pages, collections }
}
