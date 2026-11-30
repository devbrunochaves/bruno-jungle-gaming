import { http, type DefaultBodyType, type HttpResponseResolver, type PathParams } from 'msw'
import { API, applyNetworkConditions } from '../http'

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete'

/** Registra um handler REST aplicando as condições de rede do cenário ativo. */
export function route<P extends PathParams = PathParams>(method: Method, path: string, resolver: HttpResponseResolver<P, DefaultBodyType>) {
  return http[method]<P>(`${API}${path}`, async (info) => {
    const fault = await applyNetworkConditions(info.request)
    if (fault) return fault
    try {
      return await resolver(info)
    } catch (err) {
      if (err instanceof Response) return err
      throw err
    }
  })
}
