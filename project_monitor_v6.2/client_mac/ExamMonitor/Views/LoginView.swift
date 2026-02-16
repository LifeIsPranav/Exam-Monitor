import SwiftUI
import AppKit

/// Custom text field with light background matching Windows version
struct StyledTextField: View {
    let placeholder: String
    @Binding var text: String
    var onSubmit: (() -> Void)? = nil
    
    var body: some View {
        ZStack(alignment: .leading) {
            if text.isEmpty {
                Text(placeholder)
                    .font(.system(size: 13))
                    .foregroundColor(Color(hex: "868e96"))
                    .padding(.horizontal, 12)
            }
            
            TextField("", text: $text)
                .textFieldStyle(.plain)
                .font(.system(size: 13))
                .foregroundColor(Color(hex: "1a1a2e"))
                .padding(.horizontal, 12)
                .padding(.vertical, 10)
                .onSubmit { onSubmit?() }
        }
        .background(
            RoundedRectangle(cornerRadius: 10)
                .fill(Color(hex: "f1f3f5"))
        )
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(Color(hex: "e9ecef"), lineWidth: 1)
        )
    }
}

/// Login view - shown first to collect user information.
struct LoginView: View {
    @EnvironmentObject var appState: AppState
    
    @State private var name = ""
    @State private var rollNumber = ""
    @State private var email = ""
    @State private var errorMessage = ""
    
    var body: some View {
        VStack(spacing: 0) {
            Spacer()
            
            VStack(spacing: 16) {
                // Logo from bundled icon.png (same as Windows version)
                Group {
                    if let iconPath = Bundle.main.path(forResource: "icon", ofType: "png"),
                       let nsImage = NSImage(contentsOfFile: iconPath) {
                        Image(nsImage: nsImage)
                            .resizable()
                            .aspectRatio(contentMode: .fit)
                            .frame(width: 56, height: 56)
                    } else {
                        Image(systemName: "shield.checkered")
                            .font(.system(size: 40))
                            .foregroundColor(Color(hex: "1a1a2e"))
                    }
                }
                .padding(.bottom, 4)
                
                // Title
                Text("Welcome to Exam Monitor")
                    .font(.system(size: 22, weight: .bold))
                    .foregroundColor(Color(hex: "1a1a2e"))
                
                // Subtitle
                Text("Please enter your details to continue.\nThis information will be used to identify your submissions.")
                    .font(.system(size: 13))
                    .foregroundColor(Color(hex: "868e96"))
                    .multilineTextAlignment(.center)
                    .padding(.bottom, 8)
                
                // Card
                VStack(alignment: .leading, spacing: 16) {
                    // Name
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Full Name")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(Color(hex: "1a1a2e"))
                        
                        StyledTextField(placeholder: "Enter your full name", text: $name, onSubmit: focusRoll)
                    }
                    
                    // Roll Number
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Roll Number")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(Color(hex: "1a1a2e"))
                        
                        StyledTextField(placeholder: "Enter your roll number", text: $rollNumber, onSubmit: focusEmail)
                    }
                    
                    // Email
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Email Address")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundColor(Color(hex: "1a1a2e"))
                        
                        StyledTextField(placeholder: "your.email@example.com", text: $email, onSubmit: validateAndContinue)
                    }
                    
                    // Error message
                    if !errorMessage.isEmpty {
                        Text(errorMessage)
                            .font(.system(size: 11))
                            .foregroundColor(.red)
                    }
                    
                    // Continue button
                    Button(action: validateAndContinue) {
                        Text("Continue")
                            .font(.system(size: 14, weight: .bold))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .frame(height: 40)
                            .background(Color(hex: "1a1a2e"))
                            .cornerRadius(10)
                    }
                    .buttonStyle(.plain)
                }
                .padding(32)
                .background(
                    RoundedRectangle(cornerRadius: 12)
                        .fill(Color.white)
                        .shadow(color: Color.black.opacity(0.06), radius: 8, y: 2)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 12)
                        .stroke(Color(hex: "e9ecef"), lineWidth: 1)
                )
                .frame(maxWidth: 400)
                
                // Warning
                HStack(spacing: 4) {
                    Image(systemName: "exclamationmark.triangle.fill")
                        .font(.system(size: 11))
                        .foregroundColor(Color(hex: "fd7e14"))
                    Text("You cannot change this information after proceeding.")
                        .font(.system(size: 11))
                        .foregroundColor(Color(hex: "868e96"))
                }
                .padding(.top, 8)
            }
            .padding(.horizontal, 40)
            
            Spacer()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color(hex: "f8f9fa"))
    }
    
    private func validateAndContinue() {
        let trimmedName = name.trimmingCharacters(in: .whitespaces)
        let trimmedRoll = rollNumber.trimmingCharacters(in: .whitespaces)
        let trimmedEmail = email.trimmingCharacters(in: .whitespaces)
        
        if trimmedName.isEmpty {
            errorMessage = "Please enter your full name"
            return
        }
        if trimmedName.count < 2 {
            errorMessage = "Please enter a valid name"
            return
        }
        if trimmedRoll.isEmpty {
            errorMessage = "Please enter your roll number"
            return
        }
        if trimmedEmail.isEmpty {
            errorMessage = "Please enter your email address"
            return
        }
        if !trimmedEmail.contains("@") || !(trimmedEmail.split(separator: "@").last?.contains(".") ?? false) {
            errorMessage = "Please enter a valid email address"
            return
        }
        
        errorMessage = ""
        appState.login(name: trimmedName, rollNumber: trimmedRoll, email: trimmedEmail)
    }
    
    private func focusRoll() {}
    private func focusEmail() {}
}
