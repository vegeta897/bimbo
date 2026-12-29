import fs from "node:fs/promises"
import { existsSync } from "node:fs"
import path from "node:path"

import { activeProject, Project } from "../index.js" // TODO build() should accept a project argument
import strings from "../config/strings.js"
import { ContentItem, getProjectContent } from "./content.ts"
import { compileWithTemplate } from "./templater.js"
import { clearDirectory, setPropertyByPath, type Nested } from "./util.ts"
import { processProjectPages } from "./pages.ts"

// temporary type assist for activeProject
const getActiveProject = () => activeProject as null | Project

let building = false

export type SiteData = {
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

    const data: SiteData = {
        _content: {},
        _globals: project.globals_meta,
        _collections: {},
    }

    // delete previous build
    await clearDirectory(project.paths.OUTPUT)

    const contentItems = await getProjectContent(project)

    // copy content assets
    for (const item of contentItems) {
        setPropertyByPath(data._content, item.path, item)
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

    const { pages, collections } = await processProjectPages(
        project,
        contentItems,
    )
    data._collections = collections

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

    const partialsPath = path.join(project.paths.PARTIALS)
    await Promise.all(
        pages.map(async (page) => {
            if (page.compile) {
                const pageData = page.data || {}
                const compiled = await compileWithTemplate(
                    page.template || page.file.fullPath,
                    { ...data, ...pageData },
                    partialsPath,
                )
                await fs.writeFile(page.outputPath, compiled)
            } else {
                await fs.cp(page.file.fullPath, page.outputPath)
            }
        }),
    )

    // copy static pages
    await fs.cp(project.paths.STATIC, project.paths.OUTPUT, {
        recursive: true,
    })

    console.timeEnd("build")
    building = false
}
