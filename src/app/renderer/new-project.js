// Listen for list of starters sent from main process
window.electron.onStartersList((starters) => {
    const startersSelect = document.getElementById("starter")
    starters.forEach((starter) => {
        const option = document.createElement("option")
        option.value = starter
        option.text = starter
        startersSelect.add(option)
    })
})

const projectRootInput = document.getElementById("projectRoot")
const browseRootButton = document.getElementById("browseRoot")
const projectPathHint = document.getElementById("projectPathHint")
const projectTitleInput = document.getElementById("title")

browseRootButton.addEventListener("click", async (event) => {
    event.preventDefault()
    const projectRoot = await window.electron.pickDirectory()
    projectRootInput.value = projectRoot
    setProjectPath(projectRoot, projectTitleInput.value)
})

projectTitleInput.addEventListener("input", () => {
    setProjectPath(projectRootInput.value, projectTitleInput.value)
})

function setProjectPath(root, title) {
    if (!root) return
    const slash = root.includes("/") ? "/" : "\\"
    const path = root + slash + title
    projectPathHint.innerHTML = `your project will be created at <code class="has-text-info">${path}</code>`
}
