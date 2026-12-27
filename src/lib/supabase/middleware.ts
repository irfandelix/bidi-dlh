import { NextResponse, type NextRequest } from 'next/server'
import { verifySignedSession } from '@/lib/session'

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request,
  })

  // Cek & verifikasi tanda tangan cookie custom login
  const bidiSession = request.cookies.get('bidi_session')?.value
  const validSession = await verifySignedSession(bidiSession)

  const isLoginPage = request.nextUrl.pathname.startsWith('/login')
  const isApiRoute = request.nextUrl.pathname.startsWith('/api')
  const isPublicRoute = request.nextUrl.pathname.startsWith('/pengawasan/link/') || 
                        request.nextUrl.pathname.startsWith('/pengaduan/hasil/') || 
                        request.nextUrl.pathname.startsWith('/pengaduan/isi/') || 
                        request.nextUrl.pathname.startsWith('/pengaduan/token') ||
                        request.nextUrl.pathname.startsWith('/perizinan/arus') ||
                        request.nextUrl.pathname.startsWith('/checklist-perizinan') ||
                        request.nextUrl.pathname.startsWith('/pengawasan/mandiri') ||
                        request.nextUrl.pathname.startsWith('/privacy')

  // Jika belum login (atau cookie tidak valid) dan mencoba mengakses halaman selain login, api, atau public route
  if (!validSession && !isLoginPage && !isApiRoute && !isPublicRoute) {
    const redirectRes = NextResponse.redirect(new URL('/login', request.url))
    if (bidiSession) {
      redirectRes.cookies.delete('bidi_session')
    }
    return redirectRes
  }

  // Jika sudah login dan mencoba mengakses halaman login
  if (validSession && isLoginPage) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  // Perpanjang masa aktif sesi 6 jam hanya saat ada navigasi halaman (bukan polling API).
  if (validSession && bidiSession && !isApiRoute) {
    response.cookies.set('bidi_session', bidiSession, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 6,
      path: '/',
    })
  }

  return response
}
