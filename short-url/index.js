// Keep paths, query strings and API requests intact. The production Worker
// owns the assets, data bindings and CARTO configuration for both addresses.
export default {
  fetch(request, env) {
    return env.SITE.fetch(request)
  },
}
