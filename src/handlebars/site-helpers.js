import _ from "lodash"
import moment from "moment"
import * as feather from "feather-icons"
import { groupByFn } from "../lib/util.ts"

// TODO copy over to user data and load dynamically

export default {
    formatDate: function (date, format) {
        return moment(date).utc().format(format)
    },
    getIcon: function (name, options) {
        const icon = feather.icons[name] || feather.icons.x // fallback to x
        icon.attrs = { ...icon.attrs, ...options.hash }
        return icon.toSvg()
    },
    useFirstValid: function () {
        // TODO get rid of this
        const valid = _.filter(arguments, (arg) => {
            return _.isString(arg)
        })

        return valid[0]
    },
    isCollectionSortAscending: function (name, key, options) {
        // TODO shouldn't have hardcoded ".rules" here
        const SORTS = _.find(
            options.data.root._project_meta.rules, // options.data.root == all page data
            (v) => v.name == name,
        ).sort

        const ORDER = _.find(SORTS, (v) => v.key == key).order

        return ORDER == "ascending"
    },
    toJSON: function (value) {
        return JSON.stringify(value, null, 2)
    },
    list: function (collectionOrName, options) {
        let output = getList(collectionOrName, options)
        if (options.hash.group) {
            output = Object.fromEntries(
                groupByFn(output, (item) => item[options.hash.group]),
            )
        }
        if (options.hash.limit) {
            if (options.hash.group) {
                for (const [key, group] of Object.entries(output)) {
                    output[key] = group.slice(0, options.hash.limit)
                }
            } else {
                output = output.slice(0, options.hash.limit)
            }
        }
        // TODO "skip", or "pageNum" and "perPage" parameters for pagination
        return output
    },
    sequence: function (collectionOrName, content, options) {
        let collection = getList(collectionOrName, options)
        const contentIndex = collection.findIndex(
            (item) => item.content === content,
        )
        const output = {}
        if (contentIndex < 0) {
            logger.warn("content not found in sequence")
            return output
        }
        if (contentIndex < collection.length - 1)
            output.next = collection[contentIndex + 1]
        if (contentIndex > 0) output.prev = collection[contentIndex - 1]
        return output
    },
}

function getList(collection, options) {
    let list = collection
    if (typeof collection === "string") {
        list = options.data.root._collections[collection]
        if (!list) throw Error(`there is no collection named "${collection}"`)
    }
    if (!Array.isArray(list)) {
        list = Object.values(list)
    }
    for (const [key, value] of Object.entries(options.hash)) {
        // skip reserved keys
        if (["sort", "order", "limit", "group"].includes(key)) continue
        list = list.filter((item) => {
            if (!item[key]) return !value // include items without key if value is false
            if (Array.isArray(item[key])) return item[key].includes(value)
            else return item[key] === value
        })
    }
    if (options.hash.sort) {
        list.sort((a, b) => {
            return options.hash.order === "descending"
                ? b[options.hash.sort] - a[options.hash.sort]
                : a[options.hash.sort] - b[options.hash.sort]
        })
    }
    return list
}
