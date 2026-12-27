import path from "node:path"
import fs from "node:fs/promises"
import { existsSync } from "node:fs"

export function setPropertyByPath(
    object: Record<string, any>,
    propertyPath: string,
    value: any,
) {
    const splitPath = propertyPath.split(path.sep)
    const lastProperty = splitPath.pop()!
    let context = object
    for (let i = 0; i < splitPath.length; i++) {
        const property = splitPath[i]
        if (!(property in context)) {
            context[property] = {}
        }
        context = context[property]
        if (context.constructor !== Object) {
            throw Error("property is not an object")
        }
    }
    context[lastProperty] = value
}

export function getPropertyByPath(
    object: Record<string, any>,
    propertyPath: string,
) {
    const splitPath = propertyPath.split(path.sep)
    let context = object
    for (let i = 0; i < splitPath.length; i++) {
        const property = splitPath[i]
        if (!(property in context)) throw Error("invalid property name")
        context = context[property]
    }
    return context
}

export async function clearDirectory(dir: string) {
    if (existsSync(dir)) {
        await fs.rm(dir, {
            recursive: true,
            force: true,
            maxRetries: 10, // sometimes files are temporarily locked
        })
    }
    await fs.mkdir(dir)
}

export type ProjectFile = {
    fullPath: string
    relativePath: string
    filename: string
    extension: string
    basename: string
    parentPath: string
    content: string
}

export async function getFilesInDirectory(dir: string) {
    const dirEntries = await fs.readdir(dir, {
        recursive: true,
        withFileTypes: true,
    })
    return await Promise.all(
        dirEntries
            .filter((d) => !d.isDirectory())
            .map(async (dirEntry) => {
                const fullPath = path.join(dirEntry.parentPath, dirEntry.name)
                const filename = dirEntry.name
                const extension = path.extname(dirEntry.name)
                return {
                    fullPath,
                    relativePath: path.relative(dir, dirEntry.parentPath),
                    filename,
                    extension,
                    basename: path.basename(filename, extension),
                    parentPath: dirEntry.parentPath,
                    content: await fs.readFile(fullPath, "utf-8"),
                } as ProjectFile
            }),
    )
}

export function groupByProperty<T extends Record<string, any>>(
    array: T[],
    groupBy: string,
) {
    const groups: Record<string, T[]> = {}
    for (const item of array) {
        const groupValue = item[groupBy]
        if (groupValue === undefined) continue
        const groupItems = Array.isArray(groupValue) ? groupValue : [groupValue]
        for (const groupItem of groupItems) {
            if (!groups[groupItem]) groups[groupItem] = []
            groups[groupItem].push(item)
        }
    }
    return groups
}
