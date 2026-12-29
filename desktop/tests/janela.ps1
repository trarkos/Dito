# Janela com uma mensagem de mentira, para o Papadito ler da tela.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
$form = New-Object Windows.Forms.Form
$form.Text = 'Mensagens'
$form.StartPosition = 'Manual'
$form.SetBounds(20, 40, 560, 420)
$form.BackColor = 'White'
$label = New-Object Windows.Forms.Label
$label.SetBounds(20, 60, 500, 90)
$label.Font = New-Object Drawing.Font('Segoe UI', 16)
$label.Text = "Could you send me the report before lunch?"
$form.Controls.Add($label)
[Windows.Forms.Application]::Run($form)
