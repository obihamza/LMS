// The same groups as Assessment::FILE_TYPES on the server, which is where the rule is enforced.
const extensions = {
  pdf: ['pdf'], word: ['doc', 'docx'], slides: ['ppt', 'pptx'], sheet: ['xls', 'xlsx'], zip: ['zip'], text: ['txt'], image: ['png', 'jpg', 'jpeg'],
}

export const fileTypeNames = (t) => ({
  pdf: 'PDF', word: 'Word', slides: 'PowerPoint', sheet: 'Excel', zip: 'ZIP', text: t('نص TXT', 'Plain text'), image: t('صورة', 'Image'),
})

export const allFileTypes = Object.keys(extensions)

/** Null means every type. An empty list means no file at all. */
export const allowedTypes = (assessment) => assessment?.file_types ?? allFileTypes
export const acceptOf = (types) => types.flatMap((type) => extensions[type]).map((extension) => `.${extension}`).join(',')
