pub(crate) fn log_path_lockers(full_path: &std::path::Path) {
    #[cfg(windows)]
    {
        log_path_lockers_windows(full_path);
    }
    #[cfg(not(windows))]
    {
        let _ = full_path;
    }
}

#[cfg(windows)]
fn log_path_lockers_windows(full_path: &std::path::Path) {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Foundation::ERROR_MORE_DATA;
    use windows_sys::Win32::System::RestartManager::{
        RM_PROCESS_INFO, RmEndSession, RmGetList, RmRegisterResources, RmStartSession,
    };

    let file_name = full_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("?");
    let wide_path: Vec<u16> = OsStr::new(full_path)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut session = 0u32;
    let mut session_key = [0u16; 33];
    let start = unsafe { RmStartSession(&mut session, 0, session_key.as_mut_ptr()) };
    if start != 0 {
        eprintln!(
            "[mcp-harness] h4_atomic_write_lockers: file={file_name} rm_start_err={start} ts_ms={}",
            crate::harness_diag_log::ts_ms()
        );
        return;
    }
    let paths = [wide_path.as_ptr()];
    let register = unsafe {
        RmRegisterResources(
            session,
            1,
            paths.as_ptr(),
            0,
            std::ptr::null(),
            0,
            std::ptr::null(),
        )
    };
    if register != 0 {
        eprintln!(
            "[mcp-harness] h4_atomic_write_lockers: file={file_name} rm_register_err={register} ts_ms={}",
            crate::harness_diag_log::ts_ms()
        );
        let _ = unsafe { RmEndSession(session) };
        return;
    }
    let mut needed = 0u32;
    let mut count = 16u32;
    let mut infos: [RM_PROCESS_INFO; 16] = unsafe { std::mem::zeroed() };
    let first = unsafe {
        RmGetList(
            session,
            &mut needed,
            &mut count,
            infos.as_mut_ptr(),
            std::ptr::null_mut(),
        )
    };
    if first == ERROR_MORE_DATA {
        eprintln!(
            "[mcp-harness] h4_atomic_write_lockers: file={file_name} rm_get_list_err={first} needed={needed} ts_ms={}",
            crate::harness_diag_log::ts_ms()
        );
        let _ = unsafe { RmEndSession(session) };
        return;
    }
    if first != 0 {
        eprintln!(
            "[mcp-harness] h4_atomic_write_lockers: file={file_name} rm_get_list_err={first} ts_ms={}",
            crate::harness_diag_log::ts_ms()
        );
        let _ = unsafe { RmEndSession(session) };
        return;
    }
    count = count.min(infos.len() as u32);
    for info in &infos[..count as usize] {
        let name = wide_to_lossy(&info.strAppName);
        eprintln!(
            "[mcp-harness] h4_atomic_write_lockers: file={file_name} process={name} pid={} ts_ms={}",
            info.Process.dwProcessId,
            crate::harness_diag_log::ts_ms()
        );
    }
    let _ = unsafe { RmEndSession(session) };
}

#[cfg(windows)]
fn wide_to_lossy(wide: &[u16; 256]) -> String {
    let end = wide.iter().position(|&c| c == 0).unwrap_or(wide.len());
    String::from_utf16_lossy(&wide[..end])
}