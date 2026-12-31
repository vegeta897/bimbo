import fs from "node:fs/promises"
import { existsSync } from "node:fs"
import path from "node:path"

import { activeProject, Project } from "../index.js" // TODO build() should accept a project argument
import config from "../config/index.js"
import strings from "../config/strings.js"
import { ContentItem, getProjectContent } from "./content.ts"
import { compileWithTemplate } from "./templater.js"
import {
    clearDirectory,
    getFilesInDirectory,
    setPropertyByPath,
    type Nested,
} from "./util.ts"
import { processProjectPages } from "./pages.ts"

// temporary type assist for activeProject
const getActiveProject = () => activeProject as null | Project

let building = false

export type SiteContext = {
    _content: Nested<ContentItem>
    _globals: Record<string, any>
    _collections: Record<string, any[]>
}

export async function build(isPostDeploy = false) {
    const project = getActiveProject()
    if (!project || building) return

    building = true
    console.time("build")
    logger.info(strings.generator.buildStart(isPostDeploy))

    // TODO add assetFiles to context so it can be used in the "asset" hbs helper
    const context: SiteContext = {
        _content: {},
        _globals: project.globals_meta,
        _collections: {},
    }

    // delete previous build
    await clearDirectory(project.paths.OUTPUT)

    const assetFiles = await getFilesInDirectory(project.paths.ASSETS)
    const contentItems = await getProjectContent(project, assetFiles)
    // attach content to site context and copy to output
    for (const item of contentItems) {
        setPropertyByPath(context._content, item.path, item)
        if (!item.outputDir || !item.outputPath) continue
        const outputDir = path.join(
            project.paths.OUTPUT,
            "content",
            item.file.relativePath,
        )
        if (!existsSync(outputDir)) {
            await fs.mkdir(outputDir, { recursive: true })
        }
        await fs.copyFile(
            item.file.fullPath,
            path.join(outputDir, item.file.filename),
        )
    }

    // gather pages and collections
    const { pages, collections } = await processProjectPages(
        project,
        contentItems,
    )
    // TODO try making a Collection class that extends an iterator and has props like .name
    context._collections = collections

    // create output dirs
    const outputPaths: string[] = []
    for (const { file } of pages) {
        if (!file.relativePath) continue
        if (outputPaths.includes(file.relativePath)) continue
        const outputDir = path.join(project.paths.OUTPUT, file.relativePath)
        if (existsSync(outputDir)) continue
        // could be more efficient by only creating deepest dirs
        await fs.mkdir(outputDir, { recursive: true })
    }

    // compile hbs (or copy html) pages
    // this is done after processProjectPages so that collections are in site context
    const partialsPath = path.join(project.paths.PARTIALS)
    await Promise.all(
        pages.map(async (page) => {
            if (page.compile) {
                const pageContext = page.context || {}
                const compiled = await compileWithTemplate(
                    page.template || page.file.fullPath,
                    { ...context, ...pageContext },
                    partialsPath,
                )
                await fs.writeFile(page.outputPath, compiled)
            } else {
                await fs.cp(page.file.fullPath, page.outputPath)
            }
        }),
    )

    // TODO add cache-busting URL params to .css calls in dev mode, to address live-reloads failing to trigger on css changes
    // copy static and assets
    if (existsSync(project.paths.STATIC)) {
        await fs.cp(project.paths.STATIC, project.paths.OUTPUT, {
            recursive: true,
        })
    }
    if (existsSync(project.paths.ASSETS)) {
        await fs.cp(
            project.paths.ASSETS,
            path.join(project.paths.OUTPUT, config.PROJECT_PATHS.ASSETS),
            {
                recursive: true,
            },
        )
    }

    console.timeEnd("build")
    building = false
}
