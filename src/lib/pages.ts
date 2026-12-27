import path from "node:path"

import { parse as parseYaml } from "yaml"

import type { Project } from "../index.js"
import config from "../config/index.js"
import {
    getFilesInDirectory,
    getPropertyByPath,
    groupByProperty,
    type ProjectFile,
} from "./util.ts"
import type { SiteData } from "./site-generator.ts"
import { renderMdToHtml } from "./templater.js"

type Page = {
    template?: string
    data?: Record<string, any>
    file: ProjectFile
    outputPath: string
    compile?: boolean
}

type Factory = {
    template: string
    collection?: string
    content?: string
    defaults?: Record<string, any>
    group?: string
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
                if (!factory) return // skip empty YAMLs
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
                if (factory.group) {
                    const groups = groupByProperty(
                        Object.values(content),
                        factory.group,
                    )
                    // perhaps not necessary to create a collection, but why not
                    for (const [name, items] of Object.entries(groups)) {
                        const collectionItem = {
                            items,
                            title: name,
                            _relativeUrl: path.join(
                                file.relativePath,
                                name + config.BUILT_PAGE_EXTENSION,
                            ),
                        }
                        collectionItems.push(collectionItem)
                        pages.push({
                            data: collectionItem,
                            template,
                            file,
                            outputPath: path.join(
                                project.paths.OUTPUT,
                                collectionItem._relativeUrl,
                            ),
                            compile: true,
                        })
                    }
                } else {
                    for (const [name, data] of Object.entries(content)) {
                        // TODO default data values, rss
                        const collectionItem = {
                            title: name,
                            ...data,
                            // TODO detect content type to determine if md rendering is needed
                            body: await renderMdToHtml(data.body),
                            _relativeUrl: path.join(
                                file.relativePath,
                                name + config.BUILT_PAGE_EXTENSION,
                            ),
                        }
                        collectionItems.push(collectionItem)
                        pages.push({
                            data: collectionItem,
                            template,
                            file,
                            outputPath: path.join(
                                project.paths.OUTPUT,
                                collectionItem._relativeUrl,
                            ),
                            compile: true,
                        })
                    }
                }
                if (factory.collection) {
                    collections[factory.collection] = collectionItems
                }
            } else if (
                file.extension === ".hbs" ||
                file.extension === ".html"
            ) {
                const outputPath = path.join(
                    project.paths.OUTPUT,
                    file.relativePath,
                    file.basename + config.BUILT_PAGE_EXTENSION,
                )
                pages.push({
                    outputPath,
                    file,
                    compile: file.extension === ".hbs",
                })
            }
        }),
    )

    return { pages, collections }
}
