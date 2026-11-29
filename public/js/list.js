
document.addEventListener("DOMContentLoaded", () => {
    const addToggle = document.getElementById("cine-list-add-toggle");
    const addPanel = document.getElementById("cine-list-add-panel");
    const searchInput = document.getElementById("cine-list-search");
    const searchResults = document.getElementById("cine-list-search-results");
    const searchMessage = document.getElementById("cine-list-search-message");

    let searchRequest = null;

    async function apiRequest(url, options = {}) {
        const response = await fetch(url, {
            credentials: "same-origin",
            ...options,
            headers: {
                "Content-Type": "application/json",
                ...options.headers,
            },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.error || "Something went wrong.");
        }

        return data;
    }

    function openAddPanel() {
        if (!addPanel) return;

        addPanel.hidden = false;

        if (addToggle) {
            addToggle.setAttribute("aria-expanded", "true");
        }

        searchInput?.focus();
    }

    if (addToggle && addPanel) {
        addToggle.addEventListener("click", () => {
            const isOpen = !addPanel.hidden;

            addPanel.hidden = isOpen;
            addToggle.setAttribute("aria-expanded", String(!isOpen));

            if (!isOpen) {
                searchInput?.focus();
            }
        });
    }

    document.querySelectorAll("[data-open-add]").forEach((button) => {
        button.addEventListener("click", openAddPanel);
    });

    async function searchMovies(query) {
        if (!searchResults || !searchMessage) return;

        if (searchRequest) {
            searchRequest.abort();
        }

        searchRequest = new AbortController();

        searchResults.replaceChildren();

        if (query.length < 2) {
            searchMessage.textContent = "Enter at least 2 characters.";
            return;
        }

        searchMessage.textContent = "Searching movies...";

        try {
            const response = await fetch(
                `/api/movies/search?q=${encodeURIComponent(query)}`,
                {
                    credentials: "same-origin",
                    signal: searchRequest.signal,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Search failed.");
            }

            if (!data.results || data.results.length === 0) {
                searchMessage.textContent = "No movies found.";
                return;
            }

            searchMessage.textContent = `${data.results.length} results found.`;

            data.results.forEach((movie) => {
                const result = document.createElement("article");
                result.className = "cine-list-search-result";

                if (movie.posterPath) {
                    const poster = document.createElement("img");
                    poster.src = `https://image.tmdb.org/t/p/w92${movie.posterPath}`;
                    poster.alt = "";
                    poster.loading = "lazy";
                    result.appendChild(poster);
                } else {
                    const poster = document.createElement("div");
                    poster.className = "cine-list-search-no-poster";
                    poster.textContent = "No poster";
                    result.appendChild(poster);
                }

                const info = document.createElement("div");
                info.className = "cine-list-search-result-info";

                const title = document.createElement("strong");
                title.textContent = movie.title;

                const year = document.createElement("span");
                year.textContent = movie.releaseYear || "Release date unknown";

                info.append(title, year);

                const addButton = document.createElement("button");
                addButton.type = "button";
                addButton.className = "cine-button cine-button-secondary";
                addButton.textContent = "Add";
                addButton.dataset.addMovie = movie.id;

                result.append(info, addButton);
                searchResults.appendChild(result);
            });
        } catch (error) {
            if (error.name !== "AbortError") {
                searchMessage.textContent = error.message;
            }
        }
    }

    let searchDelay;

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            clearTimeout(searchDelay);

            const query = searchInput.value.trim();

            searchDelay = setTimeout(() => {
                searchMovies(query);
            }, 350);
        });
    }

    if (searchResults) {
        searchResults.addEventListener("click", async (event) => {
            const button = event.target.closest("[data-add-movie]");

            if (!button) return;

            const movieId = Number(button.dataset.addMovie);

            if (!movieId) return;

            button.disabled = true;
            button.textContent = "Adding...";

            try {
                await apiRequest("/api/list", {
                    method: "POST",
                    body: JSON.stringify({
                        movieId,
                    }),
                });

                button.textContent = "Added";
                window.location.reload();
            } catch (error) {
                button.disabled = false;
                button.textContent = "Add";
                searchMessage.textContent = error.message;
            }
        });
    }

    document.querySelectorAll(".cine-list-entry").forEach((entry) => {
        const editToggle = entry.querySelector(".cine-list-edit-toggle");
        const editPanel = entry.querySelector(".cine-list-edit-panel");

        if (editToggle && editPanel) {
            editToggle.addEventListener("click", () => {
                const isOpen = !editPanel.hidden;

                editPanel.hidden = isOpen;
                editToggle.setAttribute("aria-expanded", String(!isOpen));
                editToggle.textContent = isOpen ? "Edit" : "Close";
            });
        }
    });

    document.querySelectorAll("[data-action='save']").forEach((button) => {
        button.addEventListener("click", async () => {
            const entry = button.closest(".cine-list-entry");
            const movieId = Number(entry.dataset.movieId);
            const status = entry.querySelector("[data-edit-status]").value;
            const score = entry.querySelector("[data-edit-score]").value;
            const message = entry.querySelector("[data-edit-message]");

            button.disabled = true;
            message.textContent = "Saving changes...";

            try {
                await apiRequest(`/api/list/${movieId}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        status,
                        ...(score ? { score: Number(score) } : {}),
                    }),
                });

                if (!score && entry.dataset.currentScore !== "") {
                    await apiRequest(`/api/list/${movieId}/score`, {
                        method: "DELETE",
                    });
                }

                window.location.reload();
            } catch (error) {
                message.textContent = error.message;
                button.disabled = false;
            }
        });
    });

    document.querySelectorAll("[data-action='remove']").forEach((button) => {
        button.addEventListener("click", async () => {
            const entry = button.closest(".cine-list-entry");
            const movieId = Number(entry.dataset.movieId);

            if (!window.confirm("Remove this movie from your list?")) {
                return;
            }

            button.disabled = true;
            button.textContent = "Removing...";

            try {
                await apiRequest(`/api/list/${movieId}`, {
                    method: "DELETE",
                });

                entry.remove();
                window.location.reload();
            } catch (error) {
                const message = entry.querySelector("[data-edit-message]");
                message.textContent = error.message;

                button.disabled = false;
                button.textContent = "Remove from List";
            }
        });
    });
});
