import { detailsTypes } from './details'
import { job } from './job'
import { more } from './more'
import { project } from './project'
import { site } from './site'

export const schemaTypes = [job, project, site, more, ...detailsTypes]
