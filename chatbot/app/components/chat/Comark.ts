import shiki from '@comark/nuxt/plugins/shiki'
import c from '@shikijs/langs/c'
import cpp from '@shikijs/langs/cpp'
import diff from '@shikijs/langs/diff'
import SourceLink from './SourceLink.vue'

export default defineMarkdownComponent({
  name: 'ChatComark',
  plugins: [
    shiki({
      languages: [c, cpp, diff]
    })
  ],
  components: {
    'source-link': SourceLink
  },
  class: '*:first:mt-0 *:last:mb-0'
})
