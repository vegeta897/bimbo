import path from "node:path"
import fs from "node:fs/promises"
import { existsSync } from "node:fs"

// an object containing properties of type T, with nesting
export type Nested<T> = {
    [k: string]: T | Nested<T>
}

export function setPropertyByPath<T>(
    object: Nested<T>,
    propertyPath: string,
    value: T,
) {
    const splitPath = propertyPath.split(path.sep)
    const lastProperty = splitPath.pop()!
    let context = object
    for (let i = 0; i < splitPath.length; i++) {
        const property = splitPath[i]
        if (!(property in context)) {
            context[property] = {}
        }
        context = context[property] as Nested<T>
        if (context.constructor !== Object) {
            throw Error("property is not an object")
        }
    }
    context[lastProperty] = value
}

// TODO delete if no longer used in 1.0
export function getPropertyByPath<T>(
    object: Nested<T>,
    propertyPath: string,
): T {
    const splitPath = propertyPath.split(path.sep) as (keyof Nested<T>)[]
    let context: Nested<T> = object
    for (let i = 0; i < splitPath.length; i++) {
        const property = splitPath[i]
        if (!(property in context)) throw Error("invalid property name")
        context = context[property] as Nested<T>
    }
    return context as T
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
    text?: string
}

export async function getFilesInDirectory(
    dir: string,
    options?: {
        extensions?: string[]
        readFiles?: boolean
    },
) {
    const dirEntries = await fs.readdir(dir, {
        recursive: true,
        withFileTypes: true,
    })
    return await Promise.all(
        dirEntries
            .filter((dirEntry) => {
                if (dirEntry.isDirectory()) return false
                if (
                    options?.extensions &&
                    !options.extensions.includes(path.extname(dirEntry.name))
                ) {
                    logger.warn(
                        `"${dirEntry.name}" is not a valid file type for ${path.basename(dir)} (${options.extensions.join(", ")})`,
                    )
                    return false
                }
                return true
            })
            .map(async (dirEntry) => {
                const fullPath = path.join(dirEntry.parentPath, dirEntry.name)
                const filename = dirEntry.name
                const extension = path.extname(dirEntry.name)
                const projectFile: ProjectFile = {
                    fullPath,
                    relativePath: path.relative(dir, dirEntry.parentPath),
                    filename,
                    extension,
                    basename: path.basename(filename, extension),
                    parentPath: dirEntry.parentPath,
                }
                if (options?.readFiles) {
                    projectFile.text = await fs.readFile(fullPath, "utf-8")
                }
                return projectFile
            }),
    )
}

export function groupByFn<T>(
    list: T[],
    getGroup: (item: T) => string | string[],
) {
    const groups: Map<string, T[]> = new Map()
    for (const item of list) {
        const groupValue = getGroup(item)
        if (groupValue === undefined) continue
        const itemGroups = Array.isArray(groupValue) ? groupValue : [groupValue]
        for (const itemGroup of itemGroups) {
            const group = groups.get(itemGroup) || []
            group.push(item)
            groups.set(itemGroup, group)
        }
    }
    return groups
}
