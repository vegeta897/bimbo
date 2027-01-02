import config from "./index.js"

const urls = {
    localPreview: `http://localhost:${config.VITE_PORT}`,
    itch: "https://iznaut.itch.io/bimbo",
    tutorial: "https://bimbo.nekoweb.org/posts/2-getting-started.html",
    discord: "https://discord.gg/hkAMG3Kru8",
    supportMailto: "mailto:bimbo@iznaut.com",
    githubPackage:
        "https://raw.githubusercontent.com/iznaut/bimbo/refs/heads/main/package.json",
    bugsplat: "https://me-iznaut-com.bugsplat.com/post/electron/v2/crash.php",
}

export default urls

const trustedExternalURLs = [
    urls.localPreview,
    urls.itch,
    urls.tutorial,
    urls.discord,
    urls.supportMailto,
    "https://nekoweb.org/api",
    "https://neocities.org",
    "https://neocities.org/api",
    "https://bsky.app/settings/app-passwords",
    "https://github.com/iznaut/bimbo",
    "https://iznaut.com/",
    "https://github.com/vegeta897",
    "https://zonelets.net/",
    "https://github.com/vitor-antoni/linktree-template",
    "https://links.vitor-antoni.com.br/",
].map((url) => new URL(url))

// use URL objects to normalize comparison
export function urlIsTrusted(url) {
    return trustedExternalURLs.some(
        (trusted) => trusted.toString() === new URL(url).toString(),
    )
}
