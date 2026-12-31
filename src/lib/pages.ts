import path from "node:path"

import { parse as parseYaml } from "yaml"

import type { Project } from "../index.js"
import config from "../config/index.js"
import { getFilesInDirectory, groupByFn, type ProjectFile } from "./util.ts"
import type { SiteContext } from "./site-generator.ts"
import type { ContentItem } from "./content.ts"

type Page = {
    template?: string
    context?: Record<string, any>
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
    contentItems: ContentItem[],
) {
    const pages: Page[] = []
    const collections: SiteContext["_collections"] = {}

    const pageFiles = await getFilesInDirectory(project.paths.PAGES, {
        extensions: config.PAGE_EXTENSIONS,
        readFiles: true,
    })

    await Promise.all(
        pageFiles.map(async (file) => {
            if (file.extension === ".yaml") {
                const factory = parseYaml(file.text!) as Factory
                if (!factory) return // skip empty YAMLs
                if (!factory.template) {
                    logger.error(`factory "${file.filename}" has no template`)
                    return
                }
                const contentPath = factory.content ?? file.relativePath
                const content = contentItems.filter(
                    (item) => item.file.relativePath === contentPath,
                )
                if (content.length === 0) {
                    logger.warn(
                        `factory "${file.filename}" can't find content at "${contentPath}"`,
                    )
                    return
                }
                const template = path.join(
                    project.paths.TEMPLATES,
                    factory.template,
                )
                const collectionItems: any[] = []
                if (factory.group !== undefined) {
                    const attrName = factory.group
                    const groups = groupByFn(
                        content,
                        (item) => item.markdown?.attributes[attrName],
                    )
                    // perhaps not necessary to create a collection, but why not
                    for (const [groupName, items] of groups) {
                        const collectionItem = {
                            items,
                            title: groupName,
                            _relativeUrl: path.join(
                                "/",
                                file.relativePath,
                                groupName + config.BUILT_PAGE_EXTENSION,
                            ),
                        }
                        collectionItems.push(collectionItem)
                        pages.push({
                            context: collectionItem,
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
                    for (const item of content) {
                        // TODO default data values, rss
                        const collectionItem = {
                            title: item.file.filename,
                            content: item,
                            _relativeUrl: path.join(
                                "/",
                                file.relativePath,
                                item.file.basename +
                                    config.BUILT_PAGE_EXTENSION,
                            ),
                        }
                        if (item.markdown) {
                            Object.assign(
                                collectionItem,
                                item.markdown.attributes,
                            )
                        }
                        collectionItems.push(collectionItem)
                        pages.push({
                            context: collectionItem,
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
